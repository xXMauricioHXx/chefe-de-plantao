// PROTOTYPE - NOT FOR PRODUCTION
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { CASES } from '../src/config/cases.ts';
import { BOOKING_LEVELS, CUSTODY, RECEPTION_LEVELS } from '../src/config/economy.ts';
import type { SupportRoomId } from '../src/config/rooms.ts';
import { buffText, getSectorLeadBuff, SECTOR_IDS, SECTORS, type SectorId } from '../src/config/sectorBuffs.ts';
import { STAFF, STAFF_RULES, type Stars } from '../src/config/staff.ts';
import { FLEET_RULES } from '../src/config/vehicles.ts';
import { stepMinutes, successChance } from '../src/store/caseStore.ts';
import { useDispatchStore } from '../src/store/dispatchStore.ts';
import { useFleetStore } from '../src/store/fleetStore.ts';
import { useGameStore } from '../src/store/gameStore.ts';
import { sectorOpen, useMapStore } from '../src/store/mapStore.ts';
import { useNpcStore } from '../src/store/npcStore.ts';
import { availableStaff, leadBuff, leadOf, staffProgress, trainingGain, useStaffStore } from '../src/store/staffStore.ts';
import { demolishRoom } from '../src/systems/construction.ts';
import { applySave, snapshot } from '../src/systems/persistence.ts';
import { parseSave } from '../src/systems/saveFormat.ts';

const NOW = 1_800_000_000_000;
const MIN = 60_000;
const staff = () => useStaffStore.getState();
const member = (id: string) => staff().members[id];
const build = (room: SupportRoomId) => useMapStore.getState().setSlot('slot_1', { owned: true, room, readyAt: null });
const near = (a: number, b: number, text?: string) => assert.ok(Math.abs(a - b) < 1e-6, `${text ?? ''} ${a} != ${b}`);
/** Chefe lendário no setor: o bônus é grande o bastante para aparecer em qualquer conta. */
const lead = (sector: SectorId, id = 'xavier_falcao') => {
  if (!member(id).owned) staff().recruit(id);
  assert.deepEqual(staff().assignLead(sector, id), { ok: true });
  return leadBuff(sector);
};

beforeEach(() => applySave(null));

test('bônus = base do setor × raridade × estrelas, e cresce com as duas', () => {
  near(getSectorLeadBuff('reception', { id: 'ana_prado', stars: 1 }), 0.1);
  near(getSectorLeadBuff('reception', { id: 'karen_dutra', stars: 2 }), 0.1 * 1.4 * 1.15);
  near(getSectorLeadBuff('reception', { id: 'silvia_torres', stars: 3 }), 0.1 * 1.9 * 1.3);
  near(getSectorLeadBuff('reception', { id: 'xavier_falcao', stars: 5 }), 0.1 * 2.6 * 1.6);
  assert.equal(buffText('reception', 0.161), '-16,1% atendimento');
  assert.equal(buffText('gym', 0.12), '+12% força');
});

test('nenhum tempo cai mais que a metade, e toda estrela muda o número mostrado', () => {
  for (const id of SECTOR_IDS) {
    if (SECTORS[id].effect === 'less') assert.ok(getSectorLeadBuff(id, { id: 'xavier_falcao', stars: 5 }) <= 0.5, id);
    for (const s of STAFF) {
      const texts = ([1, 2, 3, 4, 5] as Stars[]).map((stars) => buffText(id, getSectorLeadBuff(id, { id: s.id, stars })));
      assert.equal(new Set(texts).size, 5, `${id} ${s.id}`);
    }
  }
});

test('alocar, trocar, mudar de setor e remover', () => {
  assert.ok(staff().assignLead('reception', 'ana_prado').ok);
  assert.deepEqual([member('ana_prado').status, member('ana_prado').assignedSectorId], ['assigned_lead', 'reception']);
  assert.ok(staff().assignLead('reception', 'beto_lima').ok, 'troca');
  assert.deepEqual([member('ana_prado').status, member('ana_prado').assignedSectorId, leadOf('reception')?.id], ['idle', null, 'beto_lima']);
  assert.ok(staff().assignLead('booking', 'beto_lima').ok, 'muda de setor');
  assert.deepEqual([leadOf('reception'), leadOf('booking')?.id, leadBuff('reception')], [undefined, 'beto_lima', 0]);
  staff().removeLead('booking');
  assert.deepEqual([member('beto_lima').status, leadOf('booking')], ['idle', undefined]);
});

test('só setor aberto e pessoa livre', () => {
  for (const id of ['reception', 'booking', 'cells', 'patio', 'chief_office'] as const) assert.ok(sectorOpen(id), id);
  assert.equal(staff().assignLead('kitchen', 'ana_prado').ok, false, 'sala não construída');
  assert.equal(staff().assignLead('reception', 'xavier_falcao').ok, false, 'não contratado');
  staff().injure('ana_prado', NOW);
  assert.equal(staff().assignLead('reception', 'ana_prado').ok, false, 'ferido');
  assert.equal(member('ana_prado').status, 'injured');
});

test('chefe não patrulha, não treina, não descansa e some da lista de livres até ser removido', () => {
  build('gym');
  lead('reception', 'ana_prado');
  staff().tire(['ana_prado'], 60);
  assert.equal(useDispatchStore.getState().startPatrol('vehicle_1', ['ana_prado']).ok, false);
  assert.equal(staff().train('ana_prado', NOW).ok, false);
  assert.equal(staff().rest('ana_prado', NOW).ok, false);
  assert.ok(availableStaff().every((m) => m.id !== 'ana_prado'));
  staff().removeLead('reception');
  assert.ok(availableStaff().some((m) => m.id === 'ana_prado'));
});

/** Quadros até a condição valer. */
function frames(done: () => boolean) {
  let n = 0;
  while (!done() && n < 60_000) { useNpcStore.getState().tick(1 / 60); n++; }
  assert.ok(done(), 'não aconteceu');
  return n;
}
/** Segundos simulados que a primeira pessoa passa no estado. */
function timeIn(state: string) {
  useGameStore.getState().resetGame();
  useNpcStore.getState().resetNpcs();
  const has = () => useNpcStore.getState().npcs.filter((n) => n.state === state);
  frames(() => has().length > 0);
  const { id } = has()[0];
  return frames(() => !has().some((n) => n.id === id)) / 60;
}

test('recepção e fichamento ficam mais rápidos na simulação', () => {
  const near01 = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.1, `${a} != ${b}`);
  near01(timeIn('being_served'), RECEPTION_LEVELS[1].serviceDuration);
  const served = lead('reception');
  near01(timeIn('being_served'), RECEPTION_LEVELS[1].serviceDuration * (1 - served));
  near01(timeIn('being_booked'), BOOKING_LEVELS[1].duration);
  const booked = lead('booking');
  near01(timeIn('being_booked'), BOOKING_LEVELS[1].duration * (1 - booked));
});

test('transferência paga mais com chefe nas celas', () => {
  const buff = lead('cells');
  const { money, reputation } = useGameStore.getState();
  useGameStore.getState().completeTransfer({ x: 0, z: 0 }, buff);
  const after = useGameStore.getState();
  assert.deepEqual([after.money - money, after.reputation - reputation], [Math.round(CUSTODY.transferReward * 1.26), 4]);
});

test('oficina, cozinha, academia e enfermaria usam o bônus', () => {
  const patio = lead('patio');
  useFleetStore.getState().wearVehicle('vehicle_1', 1, NOW, () => 0);
  near(useFleetStore.getState().vehicles[0].busyUntil! - NOW, FLEET_RULES.maintenanceMinutes * MIN * (1 - patio));

  build('kitchen');
  const kitchen = lead('kitchen');
  staff().tire(['ana_prado'], 50);
  staff().rest('ana_prado', NOW);
  assert.equal(member('ana_prado').busyUntil, Math.round(NOW + (STAFF_RULES.restMinutes * STAFF_RULES.kitchenRestFactor * MIN) / (1 + kitchen)));

  build('gym');
  const before = trainingGain('ana_prado');
  const gym = lead('gym');
  near(trainingGain('ana_prado') / before, 1 + gym);

  staff().injure('beto_lima', NOW, 'severe');
  build('infirmary');
  const infirmary = lead('infirmary');
  staff().advanceStaff(NOW);
  assert.equal(member('beto_lima').busyUntil, Math.round(NOW + 30 * MIN * 0.6 * (1 - infirmary)));
});

test('arsenal soma chance; laboratório e Sala do Chefe encurtam só a investigação', () => {
  const [stakeout] = CASES[0].steps;
  const [evidence, questioning] = CASES.find((c) => c.id === 'forged_bills')!.steps;
  const weak = { ...stakeout, difficulty: 100 };
  build('armory');
  const chance = () => successChance(weak, 1, ['ana_prado', 'beto_lima'], 'vehicle_1');
  const before = chance();
  const armory = lead('armory');
  near(chance(), before + armory);
  build('forensic_lab');
  const time = () => [stakeout, evidence, questioning].map((s) => stepMinutes(s, ['ana_prado'], null));
  const [op, inv, ask] = time();
  const lab = lead('forensic_lab');
  const office = lead('chief_office', 'silvia_torres');
  const after = time();
  assert.deepEqual([after[0], after[2]], [op, ask]);
  near(after[1], inv * (1 - lab) * (1 - office));
});

test('barra de progresso não anda para trás ao trocar o chefe no meio', () => {
  build('kitchen');
  staff().tire(['ana_prado'], 50);
  staff().rest('ana_prado', NOW);
  const before = staffProgress(member('ana_prado'), NOW + MIN);
  lead('kitchen');
  assert.equal(staffProgress(member('ana_prado'), NOW + MIN), before);
});

test('demolir a sala devolve o chefe à equipe', () => {
  build('gym');
  lead('gym', 'ana_prado');
  assert.ok(demolishRoom('slot_1').ok);
  assert.deepEqual([member('ana_prado').status, member('ana_prado').assignedSectorId], ['idle', null]);
});

test('save guarda os chefes; save antigo ou remendado não prende ninguém', () => {
  lead('reception', 'ana_prado');
  lead('patio', 'beto_lima');
  const before = snapshot();
  applySave(null);
  applySave(parseSave(JSON.stringify(before)));
  assert.deepEqual(snapshot(), before);

  const raw = JSON.parse(JSON.stringify(before));
  raw.staff.members.beto_lima.assignedSectorId = 'reception'; // dois no mesmo setor
  raw.staff.members.carla_nunes = { ...raw.staff.members.carla_nunes, status: 'assigned_lead', assignedSectorId: 'gym' }; // sala que não existe
  raw.staff.members.davi_rocha = { ...raw.staff.members.davi_rocha, status: 'assigned_lead', assignedSectorId: 'nada' };
  for (const key of ['assignedSectorId', 'taskTime']) delete raw.staff.members.elisa_moura[key];
  applySave(parseSave(JSON.stringify(raw)));
  assert.deepEqual(['ana_prado', 'beto_lima', 'carla_nunes', 'davi_rocha', 'elisa_moura'].map((id) => [member(id).status, member(id).assignedSectorId]),
    [['assigned_lead', 'reception'], ['idle', null], ['idle', null], ['idle', null], ['idle', null]]);
});
