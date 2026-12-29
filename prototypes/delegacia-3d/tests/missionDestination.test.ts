// PROTOTYPE - NOT FOR PRODUCTION
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { MISSION_CATEGORIES, MISSIONS, REPEATABLES, repeatMission } from '../src/config/missions.ts';
import { useGameStore } from '../src/store/gameStore.ts';
import { useMapStore } from '../src/store/mapStore.ts';
import { missionDestination } from '../src/systems/missionDestination.ts';
import { applySave } from '../src/systems/persistence.ts';

const go = (id: string) => missionDestination(MISSIONS.find((m) => m.id === id)!, useMapStore.getState().zones, useGameStore.getState());
beforeEach(() => applySave(null));

test('cada missão abre o painel em que se cumpre', () => {
  assert.deepEqual(['reception_10', 'booking_3', 'beds_4', 'calls_1', 'patrols_1', 'hire_1', 'evolve_1', 'citizens_1'].map((id) => go(id).panel),
    ['reception', 'booking', 'cells', 'calls', 'patrol', 'hire', 'staff', 'reception']);
  assert.deepEqual([go('reception_7').panel, go('booking_officers_3').panel], ['reception', 'booking']);
  useMapStore.getState().setSlot('slot_2', { owned: true, room: 'gym', readyAt: null });
  assert.equal((go('weights_2') as { id: string }).id, 'slot_2', 'equipamento leva à sala dele');
  assert.deepEqual(go('interrogation'), { panel: 'zone', id: 'interrogation', at: { x: 4.5, z: 12 } });
});

test('sala de apoio leva ao espaço livre que dá para comprar; equipamento, à sala com a melhoria mais barata', () => {
  assert.equal((go('build_1') as { id: string }).id, 'slot_1', 'nenhum liberado: o mais barato');
  useGameStore.setState({ transferred: 3 });
  assert.equal((go('build_1') as { id: string }).id, 'slot_1');
  useMapStore.getState().unlockStage(4);
  const equipment = repeatMission('growth', REPEATABLES.growth.find((r) => r.type === 'upgrade_equipment')!, 0);
  assert.equal((missionDestination(equipment, useMapStore.getState().zones, useGameStore.getState()) as { id: string }).id, 'slot_1', 'o Arsenal tem a melhoria mais barata');
});

test('nenhuma missão fica sem destino, com o mapa fechado ou todo aberto', () => {
  const all = [...MISSIONS, ...MISSION_CATEGORIES.flatMap((c) => REPEATABLES[c].map((r) => repeatMission(c, r, 0)))];
  for (const open of [false, true]) {
    if (open) useMapStore.getState().unlockStage(4);
    for (const m of all) assert.ok(missionDestination(m, useMapStore.getState().zones, useGameStore.getState()).panel, m.id);
  }
});

test('missão da Recepção ou do Fichamento abre o painel no item que ela pede, com o nome que ele tem lá', () => {
  assert.deepEqual(['reception_3', 'reception_28', 'booking_28', 'reception_7'].map(go),
    [{ panel: 'reception', item: 'equipment' }, { panel: 'reception', item: 'equipment' }, { panel: 'booking', item: 'equipment' }, { panel: 'reception', item: 'reception_desks' }]);
  for (const m of MISSIONS) if (/^(reception|booking)_/.test(m.id)) assert.ok(m.part, m.id);
});
