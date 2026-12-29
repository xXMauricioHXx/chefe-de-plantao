// PROTOTYPE - NOT FOR PRODUCTION
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { CALL_TYPES, CALLS } from '../src/config/calls.ts';
import { CASE_RULES, CASES } from '../src/config/cases.ts';
import { TEAM_SUGGESTIONS } from '../src/config/taskFit.ts';
import { successChance } from '../src/store/caseStore.ts';
import { useDispatchStore } from '../src/store/dispatchStore.ts';
import { useFleetStore, type FleetVehicle } from '../src/store/fleetStore.ts';
import { useStaffStore } from '../src/store/staffStore.ts';
import { currentOdds, useWantedStore } from '../src/store/wantedStore.ts';
import { WANTED, WANTED_TIERS } from '../src/config/wanted.ts';
import { applySave } from '../src/systems/persistence.ts';
import { suggestStepTeams, suggestTeams, suggestWantedTeams } from '../src/systems/suggestTeams.ts';

const NOW = 1_800_000_000_000;
/** Fora da área em um chamado perigoso: apoio e investigação. */
const OUTSIDERS = ['hugo_sales', 'leo_barreto'];
const levels = (type: Parameters<typeof suggestTeams>[0]) => suggestTeams(type).map((t) => t.level);
const car = (n: number, category: FleetVehicle['category']): FleetVehicle => ({ id: `vehicle_${n}`, category, status: 'parked', capacityLevel: 0, busyUntil: null });

beforeEach(() => {
  applySave(null);
  OUTSIDERS.forEach((id) => useStaffStore.getState().recruit(id));
});

test('briga de bar: dois ideais, um de cada e dois fora da área, nesta ordem', () => {
  assert.deepEqual(levels('bar_fight'), ['ideal', 'mixed', 'wrong']);
  assert.deepEqual([...suggestTeams('bar_fight')[2].officerIds].sort(), [...OUTSIDERS].sort());
});

test('toda equipe sugerida pode ser despachada, em todos os chamados', () => {
  for (const type of CALL_TYPES) {
    const count = suggestTeams(type).length;
    assert.ok(count > 0 && count <= TEAM_SUGGESTIONS, type);
    for (let i = 0; i < count; i++) {
      applySave(null);
      OUTSIDERS.forEach((id) => useStaffStore.getState().recruit(id));
      const { vehicleId, officerIds } = suggestTeams(type)[i];
      assert.equal(new Set(officerIds).size, CALLS[type].officers, type);
      useDispatchStore.setState({ calls: [{ id: 'c', type, status: 'open', endsAt: NOW + 60_000, vehicleId: null, officerIds: [] }] });
      assert.deepEqual(useDispatchStore.getState().dispatchCall('c', vehicleId, officerIds, NOW), { ok: true }, type);
    }
  }
});

test('a viatura é a menor que serve, e a mais rápida entre as iguais', () => {
  useFleetStore.setState({ vehicles: [car(1, 'tactical'), car(2, 'patrol'), car(3, 'rapid_response')] });
  assert.equal(suggestTeams('bar_fight')[0].vehicleId, 'vehicle_3');
  useFleetStore.setState({ vehicles: [car(1, 'tactical')] });
  assert.equal(suggestTeams('bar_fight')[0].vehicleId, 'vehicle_1');
});

test('sem gente fora da área, as opções trazem pessoas diferentes', () => {
  applySave(null);
  const ids = suggestTeams('phone_scam').flatMap((t) => t.officerIds);
  assert.ok(ids.length > 1);
  assert.equal(new Set(ids).size, ids.length);
});

test('sem viatura livre ou sem energia, não há sugestão', () => {
  useFleetStore.setState((s) => ({ vehicles: s.vehicles.map((v) => ({ ...v, status: 'maintenance' as const })) }));
  assert.deepEqual(suggestTeams('bar_fight'), []);
  useStaffStore.setState((s) => ({ members: Object.fromEntries(Object.entries(s.members).map(([id, m]) => [id, { ...m, energy: 0 }])) }));
  assert.deepEqual(suggestTeams('phone_scam'), []);
});

test('casos: toda etapa tem equipes válidas, da maior chance para a menor', () => {
  useFleetStore.setState({ vehicles: [car(1, 'patrol'), car(2, 'tactical')] });
  for (const { tier, steps } of CASES) for (const step of steps) {
    const teams = suggestStepTeams(step, tier);
    assert.ok(teams.length > 0 && teams.length <= TEAM_SUGGESTIONS, step.id);
    const chances = teams.map((t) => successChance(step, tier, t.officerIds, t.vehicleId));
    assert.deepEqual(chances, chances.toSorted((a, b) => b - a), step.id);
    for (const { officerIds, vehicleId } of teams) {
      assert.equal(new Set(officerIds).size, step.officers, step.id);
      assert.equal(vehicleId !== null, !!step.needsVehicle, step.id);
      for (const id of officerIds) assert.ok(useStaffStore.getState().members[id].energy >= CASE_RULES.energyCost);
    }
  }
});

test('casos: etapa que pode falhar leva a viatura tática, que aumenta a chance', () => {
  useFleetStore.setState({ vehicles: [car(1, 'patrol'), car(2, 'tactical')] });
  const step = CASES.flatMap((c) => c.steps).find((s) => s.kind === 'operation' && s.difficulty && s.needsVehicle)!;
  assert.equal(suggestStepTeams(step, 1)[0].vehicleId, 'vehicle_2');
});

test('procurados: vai o máximo de gente que cabe, ou o mínimo na investigação, da maior chance para a menor', () => {
  useFleetStore.setState({ vehicles: [car(1, 'patrol'), car(2, 'tactical')] });
  for (const config of WANTED) for (const [stage, { difficulty }] of config.stages.entries()) {
    useWantedStore.setState((s) => ({ records: { ...s.records, [config.id]: { ...s.records[config.id], stage } } }));
    const { min, max } = WANTED_TIERS[config.tier].officers;
    const teams = suggestWantedTeams(config);
    assert.ok(teams.length > 0 && teams.length <= TEAM_SUGGESTIONS, config.id);
    const chances = teams.map((t) => currentOdds(config, t.vehicleId, t.officerIds).odds.chance);
    assert.deepEqual(chances, chances.toSorted((a, b) => b - a), config.id);
    for (const { officerIds, vehicleId } of teams) {
      assert.equal(new Set(officerIds).size, difficulty === null ? min : max, config.id);
      if (difficulty !== null) assert.equal(vehicleId, 'vehicle_2');
    }
  }
  // Só com a viatura de dois lugares, a equipe encolhe até o que cabe; sem nenhuma, não há sugestão.
  const boss = WANTED.find((w) => w.tier === 3)!;
  useFleetStore.setState({ vehicles: [car(1, 'patrol')] });
  assert.ok(suggestWantedTeams(boss).every((t) => t.officerIds.length === 2));
  useFleetStore.setState({ vehicles: [] });
  assert.deepEqual(suggestWantedTeams(boss), []);
});
