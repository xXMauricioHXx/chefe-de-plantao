// PROTOTYPE - NOT FOR PRODUCTION
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { CALLS, PATROL_RULES } from '../src/config/calls.ts';
import { CASE_RULES } from '../src/config/cases.ts';
import { STAFF_RULES } from '../src/config/staff.ts';
import { FLEET_RULES } from '../src/config/vehicles.ts';
import { FLEET_YARD, GRID } from '../src/config/zones.ts';
import { useCaseStore } from '../src/store/caseStore.ts';
import { useDebugStore } from '../src/store/debugStore.ts';
import { dispatchReward, useDispatchStore } from '../src/store/dispatchStore.ts';
import { hasFreeCar, useFleetStore, type FleetVehicle } from '../src/store/fleetStore.ts';
import { vehicleShortcuts } from '../src/systems/vehicleShortcuts.ts';
import { useGameStore } from '../src/store/gameStore.ts';
import { useMapStore } from '../src/store/mapStore.ts';
import { useNoticeStore } from '../src/store/noticeStore.ts';
import { useStaffStore } from '../src/store/staffStore.ts';
import { advanceMover, assignWorkshop, BAYS, createMover, driveTo, isGone, parkingSpots, WORKSHOP } from '../src/systems/fleetMotion.ts';
import { advanceAll, changeTimeScale } from '../src/systems/gameClock.ts';
import { applySave, snapshot } from '../src/systems/persistence.ts';
import { parseSave } from '../src/systems/saveFormat.ts';

const NOW = 1_800_000_000_000;
const MIN = 60_000;
const TEAM = ['ana_prado', 'beto_lima'];
const fleet = () => useFleetStore.getState();
const dispatch = () => useDispatchStore.getState();
const staff = () => useStaffStore.getState();
const notices = () => useNoticeStore.getState().notices;
const sequence = (...values: number[]) => () => (values.length > 1 ? values.shift()! : values[0]);

beforeEach(() => {
  applySave(null);
  useDebugStore.setState({ timeScale: 1 });
  useDispatchStore.setState({ nextCallAt: Infinity });
});

test('há uma vaga por veículo comprável, fora da área dos NPCs', () => {
  assert.equal(FLEET_YARD.bays.length, FLEET_RULES.bays);
  assert.equal(FLEET_YARD.extraBays.length, FLEET_RULES.extraBayCosts.length, 'cada vaga extra tem lugar na cena');
  assert.ok(FLEET_YARD.bounds.xStart >= GRID.xEnd);
  useGameStore.setState({ money: 99_999 });
  assert.equal(fleet().buyVehicle('transport_bus').ok, false, 'um ônibus só');
});

test('patrulha que quebra a viatura paga o ciclo, avisa e libera a equipe', () => {
  dispatch().startPatrol('vehicle_1', TEAM, NOW, () => 0);
  const { money } = useGameStore.getState();
  // Sem pista; a viatura quebra.
  dispatch().advanceDispatch(NOW + 5 * MIN, sequence(0.5, 0));
  assert.equal(useGameStore.getState().money, money + 110);
  assert.deepEqual(dispatch().patrols, []);
  assert.deepEqual([fleet().vehicles[0].status, fleet().vehicles[0].busyUntil], ['maintenance', NOW + 5 * MIN + FLEET_RULES.maintenanceMinutes * MIN]);
  assert.deepEqual(TEAM.map((id) => staff().members[id].status), ['idle', 'idle']);
  assert.match(notices()[0].text, /oficina/);
});

test('pista de Procurado gera aviso próprio; patrulha interrompida não paga nem quebra', () => {
  dispatch().startPatrol('vehicle_1', TEAM, NOW, () => 0);
  dispatch().advanceDispatch(NOW + 5 * MIN, sequence(0, 0.9, 0));
  assert.ok(notices().some((n) => n.title === 'Pista: Duas Rodas (1/2)'));
  const { money } = useGameStore.getState();
  assert.ok(dispatch().stopPatrol(dispatch().patrols[0].id, NOW + 6 * MIN).ok);
  assert.deepEqual([useGameStore.getState().money, fleet().vehicles[0].status], [money, 'parked']);
});

test('quem termina um chamado sem energia descansa sozinho; ninguém fica parado sem poder agir', () => {
  const costs = [...Object.values(CALLS).map((c) => c.energyCost), PATROL_RULES.energyCost, CASE_RULES.energyCost];
  assert.ok(STAFF_RULES.tiredBelow >= Math.max(...costs));
  staff().tire(['ana_prado'], 70);
  useDispatchStore.setState({ calls: [{ id: 'c', type: 'disturbance', status: 'open', endsAt: NOW + MIN, vehicleId: null, officerIds: [] }] });
  assert.ok(dispatch().dispatchCall('c', 'vehicle_1', TEAM, NOW).ok);
  dispatch().advanceDispatch(NOW + 2 * MIN, () => 0.99);
  assert.deepEqual(TEAM.map((id) => staff().members[id].status), ['resting', 'idle']);
  assert.equal(notices()[0].title, CALLS.disturbance.title);
  assert.deepEqual(notices()[0].reward, dispatchReward('disturbance', 'vehicle_1', TEAM));
});

test('gemas terminam o reparo na hora', () => {
  fleet().returnVehicle('vehicle_1', Infinity, NOW, () => 0.5);
  useGameStore.setState({ gems: 5 });
  assert.equal(fleet().finishRepairWithGems('vehicle_1', NOW).ok, false);
  useGameStore.setState({ gems: 6 });
  assert.ok(fleet().finishRepairWithGems('vehicle_1', NOW).ok);
  assert.deepEqual([useGameStore.getState().gems, fleet().vehicles[0].status], [0, 'parked']);
  assert.equal(fleet().finishRepairWithGems('vehicle_1', NOW).ok, false);
});

test('mudar a velocidade do tempo vale para o que já está correndo, e voltar restaura', () => {
  dispatch().startPatrol('vehicle_1', TEAM, NOW, () => 0);
  fleet().returnVehicle('vehicle_2', Infinity, NOW, () => 0.5);
  useMapStore.getState().setSlot('slot_1', { owned: true, room: 'gym', readyAt: NOW + 2 * MIN });
  useCaseStore.getState().receiveCase('missing_bikes', NOW);
  useCaseStore.getState().acceptCase('missing_bikes', NOW);
  const left = () => [dispatch().patrols[0].endsAt, fleet().vehicles[1].busyUntil!,
    useMapStore.getState().zones.find((z) => z.id === 'slot_1')!.slot!.readyAt!].map((t) => t - NOW);
  changeTimeScale(60, NOW);
  assert.deepEqual(left(), [5000, 4000, 2000]);
  changeTimeScale(1, NOW);
  assert.deepEqual(left(), [5 * MIN, 4 * MIN, 2 * MIN]);
  changeTimeScale(60, NOW);
  advanceAll(NOW + 5000, () => 0.9);
  assert.equal(dispatch().patrols[0].cycles, 1);
});

// ---- cena ----
const vehicle = (n: number, status: FleetVehicle['status']): FleetVehicle => ({ id: `vehicle_${n}`, category: 'patrol', status, capacityLevel: 0, busyUntil: null });
const spots = (list: FleetVehicle[], workshop: Record<string, number>) => parkingSpots(list, workshop).map((s) => s.spot);

test('cada estado leva ao lugar certo; oficina cheia deixa o veículo na própria vaga', () => {
  const list = [vehicle(1, 'maintenance'), vehicle(2, 'on_patrol'), vehicle(3, 'maintenance'), vehicle(4, 'maintenance')];
  const first = assignWorkshop(list, {});
  assert.deepEqual(spots(list, first), [WORKSHOP[0], null, WORKSHOP[1], BAYS[3]]);
  // O 1 fica pronto: o 3 não troca de boxe e o 4 ocupa o que vagou.
  list[0] = vehicle(1, 'parked');
  assert.deepEqual(spots(list, assignWorkshop(list, first)), [BAYS[0], null, WORKSHOP[1], WORKSHOP[0]]);
});

test('viatura sai de ré, some, volta pela rua e pode dar meia-volta no caminho', () => {
  const m = createMover(BAYS[0]);
  assert.equal(isGone(m), false);
  driveTo(m, null);
  advanceMover(m, 1);
  assert.equal(m.angle, Math.PI, 'de ré, com a frente para a delegacia');
  driveTo(m, BAYS[0]);
  for (let i = 0; i < 100; i++) advanceMover(m, 1);
  assert.deepEqual([m.x, m.z], [BAYS[0].x, BAYS[0].z]);
  driveTo(m, null);
  for (let i = 0; i < 200; i++) advanceMover(m, 1);
  assert.equal(isGone(m), true);
  driveTo(m, null);
  assert.equal(isGone(m), true, 'continua fora');
  driveTo(m, WORKSHOP[1]);
  assert.ok(m.x > FLEET_YARD.bounds.xEnd, 'volta pelo lado de onde vêm as viaturas');
  for (let i = 0; i < 200; i++) advanceMover(m, 1);
  assert.deepEqual([m.x, m.z], [WORKSHOP[1].x, WORKSHOP[1].z]);
});

test('na lateral, a viatura sai de ré para a pista, desce até a rua e volta pelo mesmo caminho', () => {
  const side = BAYS[FLEET_RULES.bays];
  const m = createMover(side);
  const facing = m.angle;
  driveTo(m, null);
  advanceMover(m, 2);
  assert.deepEqual([m.z, m.angle], [side.z, facing], 'de ré, sem sair da linha da vaga');
  const seen: [number, number][] = [];
  const drive = () => { for (let i = 0; i < 400 && m.path.length > 0; i++) { advanceMover(m, 0.5); seen.push([m.x, m.z]); } };
  drive();
  assert.equal(isGone(m), true);
  driveTo(m, side);
  drive();
  assert.deepEqual([m.x, m.z, m.angle], [side.x, side.z, facing]);
  // Entre a rua e a linha da vaga, só pela pista: nunca por cima das outras vagas.
  assert.ok(seen.every(([x, z]) => z >= 50.4 || Math.abs(z - side.z) < 0.6 || x === FLEET_YARD.laneX));
});

test('falta viatura: atalhos oferecem patrulha, compra ou vaga, só com o que serve', () => {
  const { patrols } = dispatch();
  const now = (seats: number) => vehicleShortcuts(fleet(), dispatch().patrols, seats);
  assert.equal(patrols.length, 0);
  dispatch().startPatrol('vehicle_1', TEAM, NOW, () => 0);
  dispatch().startPatrol('vehicle_2', ['carla_nunes'], NOW, () => 0.9);
  assert.equal(hasFreeCar(fleet().vehicles, 1), false);
  assert.deepEqual(now(2).patrols.map((p) => p.vehicleId), ['vehicle_2', 'vehicle_1'], 'primeiro a que perde menos');
  assert.deepEqual([now(2).buy, now(2).bayCost], ['patrol', null]);
  assert.deepEqual([now(3).patrols.length, now(3).buy], [0, 'tactical'], 'as de 2 lugares não servem para 3');
  useGameStore.setState({ money: 1e9 });
  while (fleet().buyVehicle('patrol').ok);
  assert.deepEqual([now(2).buy, now(2).bayCost], [null, FLEET_RULES.extraBayCosts[0]]);
  while (fleet().buyBay().ok);
  while (fleet().buyVehicle('patrol').ok);
  assert.deepEqual([fleet().vehicles.length, now(2).buy, now(2).bayCost], [10, null, null], 'nove e o ônibus: pátio no máximo');
  useFleetStore.setState((s) => ({ vehicles: s.vehicles.map((v) => (v.id === 'vehicle_4' ? { ...v, status: 'maintenance', busyUntil: NOW + MIN } : v)) }));
  assert.equal(now(2).repairedAt, NOW + MIN);
});

test('vender devolve metade do preço e libera a vaga; ônibus, viatura em serviço e a última ficam', () => {
  const { money } = useGameStore.getState();
  dispatch().startPatrol('vehicle_1', TEAM, NOW, () => 0);
  assert.equal(fleet().sellVehicle('vehicle_1').ok, false, 'em patrulha');
  assert.equal(fleet().sellVehicle('vehicle_3').ok, false, 'ônibus');
  assert.ok(fleet().sellVehicle('vehicle_2').ok);
  assert.equal(useGameStore.getState().money, money + 1000);
  dispatch().stopPatrol(dispatch().patrols[0].id, NOW);
  assert.equal(fleet().sellVehicle('vehicle_1').ok, false, 'a última');
  assert.deepEqual(fleet().vehicles.map((v) => v.id), ['vehicle_1', 'vehicle_3']);
});

test('vaga nova custa dinheiro, deixa comprar mais uma viatura, tem limite e fica no save', () => {
  useGameStore.setState({ money: 6000 });
  for (let i = 0; i < 3; i++) assert.ok(fleet().buyVehicle('patrol').ok, 'o ônibus não ocupa vaga');
  assert.equal(fleet().buyBay().ok, false, 'sem dinheiro');
  useGameStore.setState({ money: 1e9 });
  assert.equal(fleet().buyVehicle('patrol').ok, false, 'pátio cheio');
  assert.ok(fleet().buyBay().ok);
  assert.ok(fleet().buyVehicle('patrol').ok);
  while (fleet().buyBay().ok);
  assert.equal(fleet().extraBays, FLEET_RULES.extraBayCosts.length);
  const text = JSON.stringify(snapshot());
  applySave(parseSave(text));
  assert.deepEqual([fleet().extraBays, fleet().vehicles.length], [FLEET_RULES.extraBayCosts.length, 7]);
  const old = JSON.parse(text);
  delete old.fleet.extraBays;
  assert.equal(parseSave(JSON.stringify(old))?.fleet?.extraBays, 0);
});
